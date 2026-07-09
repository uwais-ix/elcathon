package com.elcathon.offerengine.calculation;

import com.elcathon.offerengine.calculation.model.CalculationNode;
import com.elcathon.offerengine.calculation.service.FormulaParser;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class CalculationEngineTest {

    private FormulaParser formulaParser;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        formulaParser = new FormulaParser();
        objectMapper = new ObjectMapper();
    }

    @Test
    void formulaParser_shouldEvaluateArithmetic() {
        var values = new HashMap<String, Object>();
        values.put("A1", 10);
        values.put("B1", 5);

        Object result = formulaParser.evaluate("=A1 + B1 * 2", values);
        assertEquals(20L, result);
    }

    @Test
    void formulaParser_shouldEvaluateSumFunction() {
        var values = new HashMap<String, Object>();
        values.put("A1", 10);
        values.put("A2", 20);
        values.put("A3", 30);

        Object result = formulaParser.evaluate("=SUM(A1:A3)", values);
        assertEquals(60L, result);
    }

    @Test
    void formulaParser_shouldEvaluateAvgFunction() {
        var values = new HashMap<String, Object>();
        values.put("B1", 10);
        values.put("B2", 20);
        values.put("B3", 30);

        Object result = formulaParser.evaluate("=AVG(B1:B3)", values);
        assertInstanceOf(Double.class, result);
        assertEquals(20.0, (Double) result, 0.001);
    }

    @Test
    void formulaParser_shouldEvaluateMinMax() {
        var values = new HashMap<String, Object>();
        values.put("A1", 5);
        values.put("A2", 15);
        values.put("A3", 10);

        Object minResult = formulaParser.evaluate("=MIN(A1:A3)", values);
        assertInstanceOf(Double.class, minResult);
        assertEquals(5.0, (Double) minResult, 0.001);

        Object maxResult = formulaParser.evaluate("=MAX(A1:A3)", values);
        assertInstanceOf(Double.class, maxResult);
        assertEquals(15.0, (Double) maxResult, 0.001);
    }

    @Test
    void formulaParser_shouldEvaluateIfCondition() {
        var values = new HashMap<String, Object>();
        values.put("A1", 10);

        Object result = formulaParser.evaluate("=IF(A1 > 5, \"yes\", \"no\")", values);
        assertEquals("yes", result);
    }

    @Test
    void formulaParser_shouldEvaluateConcat() {
        var values = new HashMap<String, Object>();
        values.put("A1", "Hello");
        values.put("B1", "World");

        Object result = formulaParser.evaluate("=CONCAT(A1, \" \", B1)", values);
        assertEquals("Hello World", result);
    }

    @Test
    void formulaParser_shouldExtractCellReferences() {
        List<String> refs = formulaParser.extractCellReferences("=A1 + B2 * C3");
        assertEquals(3, refs.size());
        assertTrue(refs.contains("A1"));
        assertTrue(refs.contains("B2"));
        assertTrue(refs.contains("C3"));
    }

    @Test
    void formulaParser_shouldValidateFormula() {
        assertTrue(formulaParser.isValidFormula("=A1 + B1"));
        assertTrue(formulaParser.isValidFormula("=SUM(A1:A5)"));
        assertFalse(formulaParser.isValidFormula(""));
        assertFalse(formulaParser.isValidFormula(null));
    }

    @Test
    void formulaParser_shouldHandleDivisionByZero() {
        var values = new HashMap<String, Object>();
        values.put("A1", 10);
        values.put("B1", 0);

        assertThrows(IllegalArgumentException.class, () ->
            formulaParser.evaluate("=A1 / B1", values));
    }

    @Test
    void formulaParser_shouldHandleEmptyFormula() {
        assertNull(formulaParser.evaluate("", new HashMap<>()));
        assertNull(formulaParser.evaluate(null, new HashMap<>()));
    }

    @Test
    void formulaParser_shouldEvaluateNestedFunctions() {
        var values = new HashMap<String, Object>();
        values.put("A1", 10);
        values.put("A2", 20);
        values.put("A3", 30);
        values.put("B1", 5);

        Object result = formulaParser.evaluate("=SUM(A1:A3) + B1 * 2", values);
        assertEquals(70L, result);
    }

    @Test
    void formulaParser_shouldHandleLookup() {
        var values = new HashMap<String, Object>();
        values.put("A1", 100);
        values.put("A2", 200);
        values.put("A3", 300);

        Object result = formulaParser.evaluate("=LOOKUP(2, A1:A3)", values);
        assertInstanceOf(Double.class, result);
        assertEquals(200.0, (Double) result, 0.001);
    }

    @Test
    void calculationEngine_shouldTopologicallySortNodes() {
        var n1 = createNode("A", "INPUT");
        var n2 = createNode("B", "CALCULATION");
        var n3 = createNode("C", "OUTPUT");
        var n4 = createNode("D", "INPUT");

        var nodes = List.of(n3, n2, n1, n4);
        var connections = List.of(
            new com.elcathon.offerengine.calculation.service.CalculationEngine.Connection(n1.getId(), n2.getId()),
            new com.elcathon.offerengine.calculation.service.CalculationEngine.Connection(n2.getId(), n3.getId())
        );

        com.elcathon.offerengine.calculation.service.CalculationEngine engine =
            new com.elcathon.offerengine.calculation.service.CalculationEngine(
                null, null, null, formulaParser, objectMapper);

        var sorted = engine.topologicalSort(nodes, connections);

        // All 4 nodes present, deps respected: n1 before n2 before n3
        assertEquals(4, sorted.size());
        var ids = sorted.stream().map(CalculationNode::getId).toList();
        assertTrue(ids.indexOf(n1.getId()) < ids.indexOf(n2.getId()),
            "n1 should come before n2");
        assertTrue(ids.indexOf(n2.getId()) < ids.indexOf(n3.getId()),
            "n2 should come before n3");
    }

    @Test
    void formulaParser_shouldHandleNegativeNumbers() {
        var values = new HashMap<String, Object>();
        values.put("A1", -10);
        values.put("A2", 5);

        Object result = formulaParser.evaluate("=A1 + A2", values);
        assertEquals(-5L, result);
    }

    @Test
    void formulaParser_shouldHandleSubtraction() {
        var values = new HashMap<String, Object>();
        values.put("A1", 100);
        values.put("B1", 30);

        Object result = formulaParser.evaluate("=A1 - B1", values);
        assertEquals(70L, result);
    }

    @Test
    void formulaParser_shouldHandleMultiplication() {
        var values = new HashMap<String, Object>();
        values.put("A1", 7);
        values.put("B1", 8);

        Object result = formulaParser.evaluate("=A1 * B1", values);
        assertEquals(56L, result);
    }

    @Test
    void formulaParser_shouldHandleDivision() {
        var values = new HashMap<String, Object>();
        values.put("A1", 100);
        values.put("B1", 4);

        Object result = formulaParser.evaluate("=A1 / B1", values);
        assertEquals(25L, result);
    }

    @Test
    void formulaParser_shouldHandleParentheses() {
        var values = new HashMap<String, Object>();
        values.put("A1", 2);
        values.put("B1", 3);
        values.put("C1", 4);

        Object result = formulaParser.evaluate("=(A1 + B1) * C1", values);
        assertEquals(20L, result);
    }

    @Test
    void formulaParser_shouldExtractNoReferencesFromPlainFormula() {
        List<String> refs = formulaParser.extractCellReferences("=SUM(10, 20)");
        assertTrue(refs.isEmpty());
    }

    @Test
    void formulaParser_shouldEvaluateIfFalseCondition() {
        var values = new HashMap<String, Object>();
        values.put("A1", 1);

        Object result = formulaParser.evaluate("=IF(A1 > 5, \"yes\", \"no\")", values);
        assertEquals("no", result);
    }

    @Test
    void formulaParser_shouldEvaluateIfWithEquals() {
        var values = new HashMap<String, Object>();
        values.put("A1", 5);

        Object result = formulaParser.evaluate("=IF(A1 == 5, \"equal\", \"not\")", values);
        assertEquals("equal", result);
    }

    private CalculationNode createNode(String label, String type) {
        var node = new CalculationNode(UUID.randomUUID(), type, label);
        try {
            var idField = CalculationNode.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(node, UUID.randomUUID());
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
        return node;
    }
}
