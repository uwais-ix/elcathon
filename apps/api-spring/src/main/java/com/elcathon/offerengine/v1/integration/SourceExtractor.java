package com.elcathon.offerengine.v1.integration;

import java.io.ByteArrayInputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.FormulaEvaluator;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;

@Component
public final class SourceExtractor {
    public static final String DOCX =
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    public static final String XLSX =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    public Extraction extract(byte[] bytes, String mediaType) {
        try {
            return switch (mediaType) {
                case "text/plain", "text/markdown" -> text(bytes);
                case "application/pdf" -> pdf(bytes);
                case DOCX -> docx(bytes);
                case XLSX -> xlsx(bytes);
                default -> throw new IllegalArgumentException("Unsupported source media type: " + mediaType);
            };
        } catch (Exception exception) {
            if (exception instanceof IllegalArgumentException illegalArgumentException) {
                throw illegalArgumentException;
            }
            throw new IllegalArgumentException("Source extraction failed for " + mediaType, exception);
        }
    }

    private Extraction text(byte[] bytes) throws Exception {
        String content = StandardCharsets.UTF_8.newDecoder()
            .onMalformedInput(CodingErrorAction.REPORT)
            .onUnmappableCharacter(CodingErrorAction.REPORT)
            .decode(ByteBuffer.wrap(bytes)).toString();
        List<Chunk> chunks = new ArrayList<>();
        String[] lines = content.split("\\R", -1);
        for (int index = 0; index < lines.length; index++) {
            if (!lines[index].isBlank()) {
                chunks.add(new Chunk(lines[index], Map.of("kind", "line", "line", index + 1)));
            }
        }
        return extraction(chunks);
    }

    private Extraction pdf(byte[] bytes) throws Exception {
        List<Chunk> chunks = new ArrayList<>();
        try (var document = Loader.loadPDF(bytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            for (int page = 1; page <= document.getNumberOfPages(); page++) {
                stripper.setStartPage(page);
                stripper.setEndPage(page);
                String text = stripper.getText(document).strip();
                if (!text.isBlank()) {
                    chunks.add(new Chunk(text, Map.of("kind", "pdf-page", "page", page)));
                }
            }
        }
        return extraction(chunks);
    }

    private Extraction docx(byte[] bytes) throws Exception {
        List<Chunk> chunks = new ArrayList<>();
        try (var document = new XWPFDocument(new ByteArrayInputStream(bytes))) {
            for (int paragraph = 0; paragraph < document.getParagraphs().size(); paragraph++) {
                String text = document.getParagraphs().get(paragraph).getText().strip();
                if (!text.isBlank()) {
                    chunks.add(new Chunk(text, Map.of("kind", "docx-paragraph", "paragraph", paragraph + 1)));
                }
            }
            for (int table = 0; table < document.getTables().size(); table++) {
                var rows = document.getTables().get(table).getRows();
                for (int row = 0; row < rows.size(); row++) {
                    var cells = rows.get(row).getTableCells();
                    for (int cell = 0; cell < cells.size(); cell++) {
                        String text = cells.get(cell).getText().strip();
                        if (!text.isBlank()) {
                            chunks.add(new Chunk(text, Map.of("kind", "docx-table-cell", "table", table + 1,
                                "row", row + 1, "cell", cell + 1)));
                        }
                    }
                }
            }
        }
        return extraction(chunks);
    }

    private Extraction xlsx(byte[] bytes) throws Exception {
        List<Chunk> chunks = new ArrayList<>();
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            DataFormatter formatter = new DataFormatter(java.util.Locale.ROOT, true);
            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();
            for (int sheetIndex = 0; sheetIndex < workbook.getNumberOfSheets(); sheetIndex++) {
                var sheet = workbook.getSheetAt(sheetIndex);
                for (var row : sheet) {
                    for (var cell : row) {
                        String text = formatter.formatCellValue(cell, evaluator).strip();
                        if (!text.isBlank()) {
                            chunks.add(new Chunk(text, Map.of("kind", "xlsx-cell", "sheet", sheet.getSheetName(),
                                "cell", cell.getAddress().formatAsString())));
                        }
                    }
                }
            }
        }
        return extraction(chunks);
    }

    private Extraction extraction(List<Chunk> chunks) {
        if (chunks.isEmpty()) {
            throw new IllegalArgumentException("The source contains no extractable content");
        }
        String text = chunks.stream().map(Chunk::text).collect(java.util.stream.Collectors.joining("\n"));
        return new Extraction(text, List.copyOf(chunks));
    }

    public record Extraction(String text, List<Chunk> chunks) {
    }

    public record Chunk(String text, Map<String, Object> locator) {
        public Chunk {
            locator = Map.copyOf(new LinkedHashMap<>(locator));
        }
    }
}
