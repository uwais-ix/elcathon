package com.elcathon.offerengine.v1.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

class OfficeTemplateAnalyzerTest {
    private final OfficeTemplateAnalyzer analyzer = new OfficeTemplateAnalyzer();

    @Test
    void preservesSpreadsheetSheetsCellsAndFormulaTextWithoutEvaluation() throws Exception {
        byte[] bytes;
        try (var workbook = new XSSFWorkbook(); var output = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet("Pricing");
            sheet.createRow(0).createCell(0).setCellValue("Quantity");
            sheet.createRow(1).createCell(0).setCellValue(2);
            sheet.getRow(1).createCell(1).setCellFormula("A2*50");
            workbook.write(output);
            bytes = output.toByteArray();
        }

        var analysis = analyzer.analyze(bytes, "pricing.xlsx", OfficeTemplateAnalyzer.XLSX);

        assertThat(analysis.kind()).isEqualTo("XLSX");
        assertThat(analysis.regions()).extracting(region -> region.get("kind"))
            .contains("SHEET", "CELL", "FORMULA");
        assertThat(analysis.regions()).anySatisfy(region ->
            assertThat(region.get("formulaText")).isEqualTo("A2*50"));
    }

    @Test
    void rejectsMacroAndExternalRelationshipPackages() throws Exception {
        assertThatThrownBy(() -> analyzer.analyze(new byte[] {1}, "unsafe.xlsm", OfficeTemplateAnalyzer.XLSX))
            .isInstanceOf(OfficeTemplateAnalyzer.UnsafeTemplateException.class)
            .hasMessageContaining("Macro-enabled");

        byte[] external;
        try (var output = new ByteArrayOutputStream(); var zip = new ZipOutputStream(output)) {
            zip.putNextEntry(new ZipEntry("_rels/.rels"));
            zip.write(("<Relationships><Relationship Target=\"https://example.test\" "
                + "TargetMode=\"External\"/></Relationships>").getBytes(java.nio.charset.StandardCharsets.UTF_8));
            zip.closeEntry();
            external = output.toByteArray();
        }
        assertThatThrownBy(() -> analyzer.analyze(external, "unsafe.xlsx", OfficeTemplateAnalyzer.XLSX))
            .isInstanceOf(OfficeTemplateAnalyzer.UnsafeTemplateException.class)
            .hasMessageContaining("External");

        byte[] singleQuoted;
        try (var output = new ByteArrayOutputStream(); var zip = new ZipOutputStream(output)) {
            zip.putNextEntry(new ZipEntry("word/_rels/document.xml.rels"));
            zip.write(("<Relationships xmlns='http://schemas.openxmlformats.org/package/2006/relationships'>"
                + "<Relationship Id='rId1' Target='https://example.test/file' Type='test' "
                + "TargetMode=' External '/></Relationships>").getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            singleQuoted = output.toByteArray();
        }
        assertThatThrownBy(() -> analyzer.analyze(singleQuoted, "unsafe.docx", OfficeTemplateAnalyzer.DOCX))
            .isInstanceOf(OfficeTemplateAnalyzer.UnsafeTemplateException.class)
            .hasMessageContaining("External");
    }

    @Test
    void boundsRelationshipPartsPreviewValuesAndRegionCounts() throws Exception {
        byte[] oversizedRelationship;
        try (var output = new ByteArrayOutputStream(); var zip = new ZipOutputStream(output)) {
            zip.putNextEntry(new ZipEntry("_rels/.rels"));
            byte[] content = new byte[2 * 1024 * 1024 + 1];
            Arrays.fill(content, (byte) 'a');
            zip.write(content);
            zip.closeEntry();
            oversizedRelationship = output.toByteArray();
        }
        assertThatThrownBy(() -> analyzer.analyze(oversizedRelationship, "oversized.xlsx",
            OfficeTemplateAnalyzer.XLSX)).isInstanceOf(OfficeTemplateAnalyzer.UnsafeTemplateException.class)
            .hasMessageContaining("too large to inspect safely");

        byte[] docx;
        try (var document = new XWPFDocument(); var output = new ByteArrayOutputStream()) {
            var heading = document.createParagraph();
            heading.setStyle("Heading1");
            heading.createRun().setText("H".repeat(500));
            document.write(output);
            docx = output.toByteArray();
        }
        assertThat(analyzer.analyze(docx, "bounded.docx", OfficeTemplateAnalyzer.DOCX).regions())
            .allSatisfy(region -> assertThat(String.valueOf(region.get("label")).length()).isLessThanOrEqualTo(300));

        byte[] tooManyRegions;
        try (var workbook = new XSSFWorkbook(); var output = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet("Many");
            for (int index = 0; index < 2_001; index++) {
                sheet.createRow(index).createCell(0).setCellValue(index);
            }
            workbook.write(output);
            tooManyRegions = output.toByteArray();
        }
        assertThatThrownBy(() -> analyzer.analyze(tooManyRegions, "many.xlsx", OfficeTemplateAnalyzer.XLSX))
            .isInstanceOf(OfficeTemplateAnalyzer.UnsafeTemplateException.class)
            .hasMessageContaining("too many preview regions");
    }
}
