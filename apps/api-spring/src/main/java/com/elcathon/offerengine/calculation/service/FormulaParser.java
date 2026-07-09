package com.elcathon.offerengine.calculation.service;

import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class FormulaParser {

    private static final Pattern CELL_REF_PATTERN = Pattern.compile("^[A-Z]+[0-9]+$", Pattern.CASE_INSENSITIVE);
    private static final Pattern NUMBER_PATTERN = Pattern.compile("^-?\\d+(\\.\\d+)?$");

    private static final Set<String> FUNCTIONS = Set.of(
        "SUM", "AVG", "MIN", "MAX", "IF", "CONCAT", "LOOKUP"
    );

    private static final Map<String, Integer> PRECEDENCE = new HashMap<>();
    private static final Set<String> COMPARISON_OPS = Set.of(">", "<", ">=", "<=", "==", "!=");

    static {
        PRECEDENCE.put("||", 1);
        PRECEDENCE.put("&&", 2);
        PRECEDENCE.put(">", 3);
        PRECEDENCE.put("<", 3);
        PRECEDENCE.put(">=", 3);
        PRECEDENCE.put("<=", 3);
        PRECEDENCE.put("==", 3);
        PRECEDENCE.put("!=", 3);
        PRECEDENCE.put("+", 4);
        PRECEDENCE.put("-", 4);
        PRECEDENCE.put("*", 5);
        PRECEDENCE.put("/", 5);
    }

    public Object evaluate(String formula, Map<String, Object> cellValues) {
        if (formula == null || formula.isBlank()) {
            return null;
        }

        String expr = formula.trim();
        if (expr.startsWith("=")) {
            expr = expr.substring(1);
        }

        try {
            List<Token> tokens = tokenize(expr);
            List<Token> postfix = shuntingYard(tokens);
            return evaluatePostfix(postfix, cellValues);
        } catch (Exception e) {
            log.warn("Failed to evaluate formula '{}': {}", formula, e.getMessage());
            throw new IllegalArgumentException("Formula evaluation failed: " + e.getMessage(), e);
        }
    }

    public boolean isValidFormula(String formula) {
        if (formula == null || formula.isBlank()) {
            return false;
        }
        try {
            String expr = formula.trim();
            if (expr.startsWith("=")) {
                expr = expr.substring(1);
            }
            List<Token> tokens = tokenize(expr);
            shuntingYard(tokens);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public List<String> extractCellReferences(String formula) {
        Set<String> refs = new HashSet<>();
        if (formula == null || formula.isBlank()) {
            return List.of();
        }
        Matcher m = Pattern.compile("[A-Z]+[0-9]+", Pattern.CASE_INSENSITIVE).matcher(formula);
        while (m.find()) {
            refs.add(m.group().toUpperCase());
        }
        return new ArrayList<>(refs);
    }

    private List<Token> tokenize(String expr) {
        List<Token> tokens = new ArrayList<>();
        int i = 0;
        int len = expr.length();

        while (i < len) {
            char c = expr.charAt(i);

            if (Character.isWhitespace(c)) {
                i++;
                continue;
            }

            if (c == '"') {
                int end = expr.indexOf('"', i + 1);
                if (end == -1) {
                    throw new IllegalArgumentException("Unterminated string literal");
                }
                tokens.add(new Token(TokenType.STRING, expr.substring(i + 1, end)));
                i = end + 1;
                continue;
            }

            if (c == '(') {
                tokens.add(new Token(TokenType.LEFT_PAREN, "("));
                i++;
                continue;
            }

            if (c == ')') {
                tokens.add(new Token(TokenType.RIGHT_PAREN, ")"));
                i++;
                continue;
            }

            if (c == ',') {
                tokens.add(new Token(TokenType.COMMA, ","));
                i++;
                continue;
            }

            if (c == ':' && i + 1 < len && Character.isLetter(expr.charAt(i + 1))) {
                tokens.add(new Token(TokenType.COLON, ":"));
                i++;
                continue;
            }

            if (c == '>' || c == '<' || c == '!') {
                if (i + 1 < len && expr.charAt(i + 1) == '=') {
                    tokens.add(new Token(TokenType.OPERATOR, String.valueOf(c) + "="));
                    i += 2;
                } else {
                    tokens.add(new Token(TokenType.OPERATOR, String.valueOf(c)));
                    i++;
                }
                continue;
            }

            if (c == '=' && i + 1 < len && expr.charAt(i + 1) == '=') {
                tokens.add(new Token(TokenType.OPERATOR, "=="));
                i += 2;
                continue;
            }

            if (c == '&' && i + 1 < len && expr.charAt(i + 1) == '&') {
                tokens.add(new Token(TokenType.OPERATOR, "&&"));
                i += 2;
                continue;
            }

            if (c == '|' && i + 1 < len && expr.charAt(i + 1) == '|') {
                tokens.add(new Token(TokenType.OPERATOR, "||"));
                i += 2;
                continue;
            }

            if (c == '+' || c == '-' || c == '*' || c == '/') {
                tokens.add(new Token(TokenType.OPERATOR, String.valueOf(c)));
                i++;
                continue;
            }

            if (Character.isDigit(c)) {
                int start = i;
                boolean hasDot = false;
                while (i < len && (Character.isDigit(expr.charAt(i)) || (!hasDot && expr.charAt(i) == '.'))) {
                    if (expr.charAt(i) == '.') hasDot = true;
                    i++;
                }
                tokens.add(new Token(TokenType.NUMBER, expr.substring(start, i)));
                continue;
            }

            if (Character.isLetter(c) || c == '_') {
                int start = i;
                while (i < len && (Character.isLetterOrDigit(expr.charAt(i)) || expr.charAt(i) == '_')) {
                    i++;
                }
                String word = expr.substring(start, i);
                String upper = word.toUpperCase();

                if (FUNCTIONS.contains(upper)) {
                    tokens.add(new Token(TokenType.FUNCTION, upper));
                } else {
                    tokens.add(new Token(TokenType.CELL_REF, upper));
                }
                continue;
            }

            throw new IllegalArgumentException("Unexpected character: " + c);
        }

        return postTokenizeRanges(tokens);
    }

    private List<Token> postTokenizeRanges(List<Token> tokens) {
        List<Token> result = new ArrayList<>();
        for (int i = 0; i < tokens.size(); i++) {
            Token t = tokens.get(i);
            if (t.type == TokenType.COLON) {
                if (result.isEmpty() || i + 1 >= tokens.size()) {
                    throw new IllegalArgumentException("Invalid range expression");
                }
                Token prev = result.remove(result.size() - 1);
                Token next = tokens.get(i + 1);
                if (prev.type != TokenType.CELL_REF || next.type != TokenType.CELL_REF) {
                    throw new IllegalArgumentException("Range requires cell references on both sides");
                }
                result.add(new Token(TokenType.STRING, prev.value + ":" + next.value));
                i++;
            } else {
                result.add(t);
            }
        }
        return result;
    }

    private List<Token> shuntingYard(List<Token> tokens) {
        List<Token> output = new ArrayList<>();
        Deque<Token> stack = new LinkedList<>();
        boolean expectUnary = true;

        for (int idx = 0; idx < tokens.size(); idx++) {
            Token token = tokens.get(idx);

            switch (token.type) {
                case NUMBER, STRING -> {
                    output.add(token);
                    expectUnary = false;
                }
                case CELL_REF -> {
                    output.add(token);
                    expectUnary = false;
                }
                case FUNCTION -> {
                    stack.push(token);
                    expectUnary = true;
                }
                case COMMA -> {
                    while (!stack.isEmpty() && stack.peek().type != TokenType.LEFT_PAREN) {
                        output.add(stack.pop());
                    }
                    expectUnary = true;
                }
                case OPERATOR -> {
                    if (expectUnary && ("+".equals(token.value) || "-".equals(token.value))) {
                        stack.push(new Token(TokenType.OPERATOR, "u" + token.value));
                    } else {
                        while (!stack.isEmpty() && stack.peek().type == TokenType.OPERATOR
                               && PRECEDENCE.getOrDefault(stack.peek().value, 0)
                                  >= PRECEDENCE.getOrDefault(token.value, 0)) {
                            output.add(stack.pop());
                        }
                        stack.push(token);
                    }
                    expectUnary = true;
                }
                case LEFT_PAREN -> {
                    stack.push(token);
                    expectUnary = true;
                }
                case RIGHT_PAREN -> {
                    while (!stack.isEmpty() && stack.peek().type != TokenType.LEFT_PAREN) {
                        output.add(stack.pop());
                    }
                    if (stack.isEmpty()) {
                        throw new IllegalArgumentException("Mismatched parentheses");
                    }
                    stack.pop();
                    if (!stack.isEmpty() && stack.peek().type == TokenType.FUNCTION) {
                        output.add(stack.pop());
                    }
                    expectUnary = false;
                }
                default -> throw new IllegalArgumentException("Unexpected token: " + token);
            }
        }

        while (!stack.isEmpty()) {
            Token token = stack.pop();
            if (token.type == TokenType.LEFT_PAREN || token.type == TokenType.RIGHT_PAREN) {
                throw new IllegalArgumentException("Mismatched parentheses");
            }
            output.add(token);
        }

        return output;
    }

    private Object evaluatePostfix(List<Token> postfix, Map<String, Object> cellValues) {
        Deque<Object> stack = new LinkedList<>();

        for (Token token : postfix) {
            switch (token.type) {
                case NUMBER -> {
                    String val = token.value;
                    if (val.contains(".")) {
                        stack.push(Double.parseDouble(val));
                    } else {
                        stack.push(Long.parseLong(val));
                    }
                }
                case STRING -> stack.push(token.value);
                case CELL_REF -> {
                    Object val = cellValues != null ? cellValues.get(token.value) : null;
                    if (val == null) {
                        val = 0;
                    }
                    if (val instanceof Number n) {
                        stack.push(n.doubleValue());
                    } else {
                        stack.push(String.valueOf(val));
                    }
                }
                case OPERATOR -> {
                    if ("u+".equals(token.value) || "u-".equals(token.value)) {
                        Object a = stack.pop();
                        double da = toDouble(a);
                        stack.push("u-".equals(token.value) ? -da : da);
                    } else {
                        Object b = stack.pop();
                        Object a = stack.pop();
                        stack.push(applyOperator(token.value, a, b));
                    }
                }
                case FUNCTION -> {
                    String func = token.value;
                    stack.push(applyFunction(func, stack, cellValues));
                }
                default -> throw new IllegalArgumentException("Unexpected token in postfix: " + token);
            }
        }

        if (stack.isEmpty()) {
            return null;
        }
        return stack.pop();
    }

    private Object applyOperator(String op, Object a, Object b) {
        double da = toDouble(a);
        double db = toDouble(b);
        Object result = switch (op) {
            case "+" -> da + db;
            case "-" -> da - db;
            case "*" -> da * db;
            case "/" -> {
                if (db == 0) {
                    throw new ArithmeticException("Division by zero");
                }
                yield da / db;
            }
            case ">" -> da > db;
            case "<" -> da < db;
            case ">=" -> da >= db;
            case "<=" -> da <= db;
            case "==" -> da == db;
            case "!=" -> da != db;
            case "&&" -> (da != 0) && (db != 0);
            case "||" -> (da != 0) || (db != 0);
            default -> throw new IllegalArgumentException("Unknown operator: " + op);
        };
        if (result instanceof Double d && d == Math.floor(d) && !Double.isInfinite(d)) {
            return d.longValue();
        }
        return result;
    }

    private Object applyFunction(String func, Deque<Object> stack, Map<String, Object> cellValues) {
        return switch (func) {
            case "SUM" -> applySum(stack, cellValues);
            case "AVG" -> applyAvg(stack, cellValues);
            case "MIN" -> applyMin(stack, cellValues);
            case "MAX" -> applyMax(stack, cellValues);
            case "IF" -> applyIf(stack);
            case "CONCAT" -> applyConcat(stack);
            case "LOOKUP" -> applyLookup(stack, cellValues);
            default -> throw new IllegalArgumentException("Unknown function: " + func);
        };
    }

    private List<Object> collectFunctionArgs(Deque<Object> stack) {
        List<Object> args = new ArrayList<>();
        while (!stack.isEmpty()) {
            args.add(0, stack.pop());
        }
        return args;
    }

    private double toDouble(Object val) {
        if (val instanceof Number n) return n.doubleValue();
        try {
            return Double.parseDouble(String.valueOf(val));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private List<Double> extractRange(String ref, Map<String, Object> cellValues) {
        List<Double> values = new ArrayList<>();
        int colonIdx = ref.indexOf(':');
        if (colonIdx > 0) {
            String part1 = ref.substring(0, colonIdx).trim();
            String part2 = ref.substring(colonIdx + 1).trim();
            int[] start = parseCellRef(part1);
            int[] end = parseCellRef(part2);
            if (start == null || end == null) {
                values.add(toDouble(ref));
                return values;
            }
            int colMin = Math.min(start[0], end[0]);
            int colMax = Math.max(start[0], end[0]);
            int rowMin = Math.min(start[1], end[1]);
            int rowMax = Math.max(start[1], end[1]);
            for (int r = rowMin; r <= rowMax; r++) {
                for (int c = colMin; c <= colMax; c++) {
                    String cellKey = cellRefFromColRow(c, r);
                    Object v = cellValues.getOrDefault(cellKey, 0);
                    values.add(toDouble(v));
                }
            }
        } else {
            if (CELL_REF_PATTERN.matcher(ref.toUpperCase()).matches()) {
                Object v = cellValues.getOrDefault(ref.toUpperCase(), 0);
                values.add(toDouble(v));
            } else {
                values.add(toDouble(ref));
            }
        }
        return values;
    }

    private int[] parseCellRef(String ref) {
        String upper = ref.toUpperCase();
        String colStr = upper.replaceAll("[0-9]", "");
        String rowStr = upper.replaceAll("[A-Z]", "");
        if (colStr.isEmpty() || rowStr.isEmpty()) return null;
        int col = 0;
        for (char ch : colStr.toCharArray()) {
            col = col * 26 + (ch - 'A' + 1);
        }
        int row = Integer.parseInt(rowStr);
        return new int[]{col, row};
    }

    private String cellRefFromColRow(int col, int row) {
        StringBuilder sb = new StringBuilder();
        int c = col;
        while (c > 0) {
            c--;
            sb.insert(0, (char) ('A' + c % 26));
            c /= 26;
        }
        sb.append(row);
        return sb.toString();
    }

    private Object applySum(Deque<Object> stack, Map<String, Object> cellValues) {
        List<Object> args = collectFunctionArgs(stack);
        double total = 0;
        for (Object arg : args) {
            total += extractRange(String.valueOf(arg), cellValues).stream().mapToDouble(d -> d).sum();
        }
        return (long) total;
    }

    private Object applyAvg(Deque<Object> stack, Map<String, Object> cellValues) {
        List<Object> args = collectFunctionArgs(stack);
        List<Double> all = new ArrayList<>();
        for (Object arg : args) {
            all.addAll(extractRange(String.valueOf(arg), cellValues));
        }
        if (all.isEmpty()) return 0L;
        return all.stream().mapToDouble(d -> d).average().orElse(0);
    }

    private Object applyMin(Deque<Object> stack, Map<String, Object> cellValues) {
        List<Object> args = collectFunctionArgs(stack);
        List<Double> all = new ArrayList<>();
        for (Object arg : args) {
            all.addAll(extractRange(String.valueOf(arg), cellValues));
        }
        if (all.isEmpty()) return 0L;
        return all.stream().mapToDouble(d -> d).min().orElse(0);
    }

    private Object applyMax(Deque<Object> stack, Map<String, Object> cellValues) {
        List<Object> args = collectFunctionArgs(stack);
        List<Double> all = new ArrayList<>();
        for (Object arg : args) {
            all.addAll(extractRange(String.valueOf(arg), cellValues));
        }
        if (all.isEmpty()) return 0L;
        return all.stream().mapToDouble(d -> d).max().orElse(0);
    }

    private Object applyIf(Deque<Object> stack) {
        List<Object> args = collectFunctionArgs(stack);
        if (args.size() != 3) {
            throw new IllegalArgumentException("IF requires 3 arguments: condition, trueValue, falseValue");
        }
        boolean condition;
        Object condVal = args.get(0);
        if (condVal instanceof Boolean b) {
            condition = b;
        } else if (condVal instanceof Number n) {
            condition = n.doubleValue() != 0;
        } else {
            String s = String.valueOf(condVal);
            condition = !s.isEmpty() && !"false".equalsIgnoreCase(s) && !"0".equals(s);
        }
        return condition ? args.get(1) : args.get(2);
    }

    private Object applyConcat(Deque<Object> stack) {
        List<Object> args = collectFunctionArgs(stack);
        StringBuilder sb = new StringBuilder();
        for (Object arg : args) {
            sb.append(arg);
        }
        return sb.toString();
    }

    private Object applyLookup(Deque<Object> stack, Map<String, Object> cellValues) {
        List<Object> args = collectFunctionArgs(stack);
        if (args.size() < 2) {
            throw new IllegalArgumentException("LOOKUP requires at least 2 arguments: key, range");
        }
        String key = String.valueOf(args.get(0));
        String range = String.valueOf(args.get(1));
        List<Double> values = extractRange(range, cellValues);
        int index;
        try {
            index = Integer.parseInt(key) - 1;
        } catch (NumberFormatException e) {
            index = -1;
        }
        if (index >= 0 && index < values.size()) {
            return values.get(index);
        }
        return null;
    }

    private enum TokenType {
        NUMBER, STRING, CELL_REF, OPERATOR, FUNCTION, LEFT_PAREN, RIGHT_PAREN, COMMA, COLON
    }

    private record Token(TokenType type, String value) {}
}
