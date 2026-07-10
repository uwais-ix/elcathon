package com.elcathon.offerengine.v1;

import static org.assertj.core.api.Assertions.assertThat;

import com.elcathon.offerengine.v1.integration.SourceExtractor;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;

class SourceExtractorTest {
    private final SourceExtractor extractor = new SourceExtractor();

    @Test
    void extractsUtf8TextWithLineLocators() {
        var result = extractor.extract("first\nsecond".getBytes(StandardCharsets.UTF_8), "text/plain");
        assertThat(result.chunks()).hasSize(2);
        assertThat(result.chunks().get(0).locator()).containsEntry("kind", "line").containsEntry("line", 1);
    }

    @Test
    void extractsDocxParagraphAndTableCellLocators() throws Exception {
        byte[] bytes;
        try (var document = new XWPFDocument(); var output = new ByteArrayOutputStream()) {
            document.createParagraph().createRun().setText("Maintenance scope");
            document.createTable(1, 1).getRow(0).getCell(0).setText("Four-hour response");
            document.write(output);
            bytes = output.toByteArray();
        }
        var result = extractor.extract(bytes, SourceExtractor.DOCX);
        assertThat(result.chunks()).extracting(chunk -> chunk.locator().get("kind"))
            .contains("docx-paragraph", "docx-table-cell");
    }

    @Test
    void extractsXlsxFormulaValueWithSheetCellLocator() throws Exception {
        byte[] bytes;
        try (var workbook = new XSSFWorkbook(); var output = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet("Pricing");
            sheet.createRow(0).createCell(0).setCellValue("Monthly fee");
            sheet.createRow(1).createCell(0).setCellFormula("40+2");
            workbook.getCreationHelper().createFormulaEvaluator().evaluateAll();
            workbook.write(output);
            bytes = output.toByteArray();
        }
        var result = extractor.extract(bytes, SourceExtractor.XLSX);
        assertThat(result.chunks()).anySatisfy(chunk -> assertThat(chunk.locator())
            .containsEntry("kind", "xlsx-cell").containsEntry("sheet", "Pricing").containsEntry("cell", "A2"));
        assertThat(result.text()).contains("42");
    }

    @Test
    void extractsPdfPerPageLocators() throws Exception {
        byte[] bytes;
        try (var document = new PDDocument(); var output = new ByteArrayOutputStream()) {
            var font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            for (String text : new String[] {"Page one requirement", "Page two requirement"}) {
                var page = new PDPage();
                document.addPage(page);
                try (var content = new PDPageContentStream(document, page)) {
                    content.beginText();
                    content.setFont(font, 12);
                    content.newLineAtOffset(72, 720);
                    content.showText(text);
                    content.endText();
                }
            }
            document.save(output);
            bytes = output.toByteArray();
        }
        var result = extractor.extract(bytes, "application/pdf");
        assertThat(result.chunks()).hasSize(2);
        assertThat(result.chunks().get(1).locator()).containsEntry("kind", "pdf-page").containsEntry("page", 2);
    }
}
