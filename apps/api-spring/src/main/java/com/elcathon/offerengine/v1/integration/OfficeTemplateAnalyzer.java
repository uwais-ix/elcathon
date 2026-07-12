package com.elcathon.offerengine.v1.integration;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;
import org.w3c.dom.Element;

@Component
public final class OfficeTemplateAnalyzer {
    public static final String VERSION = "office-structure-v1";
    public static final String DOCX =
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    public static final String XLSX =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static final int MAX_ZIP_ENTRIES = 5_000;
    private static final long MAX_INFLATED_BYTES = 100L * 1024 * 1024;
    private static final int MAX_RELATIONSHIP_BYTES = 2 * 1024 * 1024;
    private static final int MAX_REGIONS = 2_000;
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{\\s*([a-zA-Z][a-zA-Z0-9_.-]{0,99})\\s*}}");

    public Analysis analyze(byte[] bytes, String fileName, String mediaType) {
        if (bytes == null || bytes.length == 0) {
            throw unsafe("The template file is empty.");
        }
        String lowerName = fileName == null ? "" : fileName.toLowerCase(Locale.ROOT);
        if (lowerName.endsWith(".docm") || lowerName.endsWith(".xlsm")) {
            throw unsafe("Macro-enabled Office templates are not supported.");
        }
        preflight(bytes);
        try {
            return switch (mediaType) {
                case DOCX -> analyzeDocx(bytes);
                case XLSX -> analyzeXlsx(bytes);
                default -> throw unsafe("Only DOCX and XLSX templates are supported.");
            };
        } catch (UnsafeTemplateException exception) {
            throw exception;
        } catch (Exception exception) {
            throw unsafe("The Office template is malformed or unsupported.");
        }
    }

    private Analysis analyzeDocx(byte[] bytes) throws Exception {
        List<Map<String, Object>> regions = new ArrayList<>();
        Set<String> placeholders = new LinkedHashSet<>();
        try (var document = new XWPFDocument(new ByteArrayInputStream(bytes))) {
            int heading = 0;
            for (int index = 0; index < document.getParagraphs().size(); index++) {
                var paragraph = document.getParagraphs().get(index);
                String text = paragraph.getText().strip();
                String style = paragraph.getStyle();
                if (!text.isBlank() && style != null && style.toLowerCase(Locale.ROOT).startsWith("heading")) {
                    regions.add(region("heading_" + ++heading, "HEADING", text, "TEXT",
                        Map.of("paragraphIndex", index), text, null));
                }
                collectPlaceholders(text, placeholders);
            }
            for (int table = 0; table < document.getTables().size(); table++) {
                var rows = document.getTables().get(table).getRows();
                String label = "Table " + (table + 1);
                if (!rows.isEmpty() && !rows.getFirst().getTableCells().isEmpty()) {
                    String candidate = rows.getFirst().getTableCells().getFirst().getText().strip();
                    if (!candidate.isBlank()) {
                        label = candidate.length() > 120 ? candidate.substring(0, 120) : candidate;
                    }
                }
                regions.add(region("table_" + (table + 1), "TABLE", label, "TABLE",
                    Map.of("tableIndex", table), label, null));
                rows.forEach(row -> row.getTableCells().forEach(cell -> collectPlaceholders(cell.getText(),
                    placeholders)));
            }
        }
        placeholders.forEach(key -> regions.add(region("placeholder_" + slug(key), "PLACEHOLDER", friendly(key),
            "TEXT", Map.of("placeholder", key), null, null)));
        requireRegionLimit(regions);
        List<Map<String, Object>> warnings = regions.isEmpty()
            ? List.of(warning("NO_REGIONS", "No headings, tables, or placeholders were detected."))
            : List.of();
        return new Analysis("DOCX", List.copyOf(regions), warnings);
    }

    private Analysis analyzeXlsx(byte[] bytes) throws Exception {
        List<Map<String, Object>> regions = new ArrayList<>();
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            for (int sheetIndex = 0; sheetIndex < workbook.getNumberOfSheets(); sheetIndex++) {
                var sheet = workbook.getSheetAt(sheetIndex);
                String sheetSlug = slug(sheet.getSheetName());
                regions.add(region("sheet_" + sheetSlug, "SHEET", sheet.getSheetName(), "TABLE",
                    Map.of("sheetName", sheet.getSheetName()), null, null));
                requireRegionLimit(regions);
                for (var row : sheet) {
                    for (Cell cell : row) {
                        String formula = cell.getCellType() == CellType.FORMULA ? cell.getCellFormula() : null;
                        String sample = sample(cell);
                        if (sample.isBlank() && formula == null) {
                            continue;
                        }
                        String address = cell.getAddress().formatAsString();
                        regions.add(region("cell_" + sheetSlug + "_" + address.toLowerCase(Locale.ROOT),
                            formula == null ? "CELL" : "FORMULA", sheet.getSheetName() + " " + address,
                            formula == null ? dataType(cell) : "NUMBER",
                            Map.of("sheetName", sheet.getSheetName(), "cellReference", address),
                            sample, formula));
                        requireRegionLimit(regions);
                    }
                }
            }
        }
        List<Map<String, Object>> warnings = regions.isEmpty()
            ? List.of(warning("NO_REGIONS", "No populated spreadsheet cells were detected."))
            : List.of();
        return new Analysis("XLSX", List.copyOf(regions), warnings);
    }

    private void preflight(byte[] bytes) {
        int entries = 0;
        long inflated = 0;
        byte[] buffer = new byte[8_192];
        try (var zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                if (++entries > MAX_ZIP_ENTRIES) {
                    throw unsafe("The Office template contains too many package entries.");
                }
                String name = entry.getName().toLowerCase(Locale.ROOT);
                if (name.contains("vbaproject.bin") || name.contains("/externallinks/")) {
                    throw unsafe("Macros and external workbook links are not supported.");
                }
                ByteArrayOutputStream relationship = name.endsWith(".rels") ? new ByteArrayOutputStream() : null;
                int count;
                while ((count = zip.read(buffer)) >= 0) {
                    inflated += count;
                    if (inflated > MAX_INFLATED_BYTES) {
                        throw unsafe("The expanded Office template is too large.");
                    }
                    if (relationship != null) {
                        if (relationship.size() + count > MAX_RELATIONSHIP_BYTES) {
                            throw unsafe("An Office relationship part is too large to inspect safely.");
                        }
                        relationship.write(buffer, 0, count);
                    }
                }
                if (relationship != null) {
                    inspectRelationships(relationship.toByteArray());
                }
            }
        } catch (UnsafeTemplateException exception) {
            throw exception;
        } catch (Exception exception) {
            throw unsafe("The file is not a valid Office Open XML package.");
        }
        if (entries == 0) {
            throw unsafe("The file is not a valid Office Open XML package.");
        }
    }

    private Map<String, Object> region(String key, String kind, String label, String dataType,
                                       Map<String, Object> locator, String sample, String formula) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("regionKey", key);
        result.put("kind", kind);
        result.put("label", bounded(label, 300));
        result.put("dataType", dataType);
        result.put("locator", boundedLocator(locator));
        result.put("sample", bounded(sample, 1_000));
        result.put("formulaText", bounded(formula, 2_000));
        return result;
    }

    private void inspectRelationships(byte[] xml) throws Exception {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(true);
        factory.setXIncludeAware(false);
        factory.setExpandEntityReferences(false);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
        factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        var document = factory.newDocumentBuilder().parse(new ByteArrayInputStream(xml));
        var relationships = document.getElementsByTagNameNS("*", "Relationship");
        for (int index = 0; index < relationships.getLength(); index++) {
            Element relationship = (Element) relationships.item(index);
            if ("external".equalsIgnoreCase(relationship.getAttribute("TargetMode").strip())) {
                throw unsafe("External Office relationships are not supported.");
            }
        }
    }

    private Map<String, Object> boundedLocator(Map<String, Object> locator) {
        Map<String, Object> bounded = new LinkedHashMap<>();
        locator.forEach((key, value) -> {
            if (value instanceof String text) {
                int maximum = "sheetName".equals(key) ? 100 : "placeholder".equals(key) ? 200 : 300;
                bounded.put(key, bounded(text, maximum));
            } else {
                bounded.put(key, value);
            }
        });
        return bounded;
    }

    private String bounded(String value, int maximum) {
        return value == null || value.length() <= maximum ? value : value.substring(0, maximum);
    }

    private Map<String, Object> warning(String code, String message) {
        return Map.of("code", code, "message", message);
    }

    private void collectPlaceholders(String text, Set<String> placeholders) {
        Matcher matcher = PLACEHOLDER.matcher(text == null ? "" : text);
        while (matcher.find()) {
            placeholders.add(matcher.group(1));
        }
    }

    private String sample(Cell cell) {
        return switch (cell.getCellType()) {
            case STRING -> cell.getStringCellValue().strip();
            case NUMERIC -> Double.toString(cell.getNumericCellValue());
            case BOOLEAN -> Boolean.toString(cell.getBooleanCellValue());
            case FORMULA -> "";
            default -> "";
        };
    }

    private String dataType(Cell cell) {
        return switch (cell.getCellType()) {
            case NUMERIC -> "NUMBER";
            case BOOLEAN -> "BOOLEAN";
            default -> "TEXT";
        };
    }

    private void requireRegionLimit(List<?> regions) {
        if (regions.size() > MAX_REGIONS) {
            throw unsafe("The template contains too many preview regions.");
        }
    }

    private String slug(String value) {
        String result = value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_")
            .replaceAll("^_+|_+$", "");
        return result.isBlank() ? "region" : result;
    }

    private String friendly(String value) {
        String spaced = value.replace('.', ' ').replace('_', ' ').replace('-', ' ').strip();
        return spaced.isBlank() ? value : Character.toUpperCase(spaced.charAt(0)) + spaced.substring(1);
    }

    private UnsafeTemplateException unsafe(String message) {
        return new UnsafeTemplateException(message);
    }

    public record Analysis(String kind, List<Map<String, Object>> regions,
                           List<Map<String, Object>> warnings) {
        public Map<String, Object> asMap() {
            return Map.of("analyzerVersion", VERSION, "kind", kind, "regions", regions, "warnings", warnings);
        }
    }

    public static final class UnsafeTemplateException extends RuntimeException {
        private UnsafeTemplateException(String message) {
            super(message);
        }
    }
}
